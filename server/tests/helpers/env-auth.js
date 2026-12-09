// Imported FIRST by auth.test.js. ES module imports run in order, so this sets the test database
// before config.js is read. (Setting process.env in the test file itself is too late: imports are hoisted.)
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/smriti_test_auth'
