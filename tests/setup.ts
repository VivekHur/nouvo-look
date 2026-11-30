// Point the app's Prisma client at the test database, never the dev one.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-123456";
