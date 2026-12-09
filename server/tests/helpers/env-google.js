// Same idea as env-auth.js, with a separate database so test files can run in parallel.
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/smriti_test_google'
