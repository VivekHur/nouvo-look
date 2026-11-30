// Point the app's Prisma client at the test database, never the dev one.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-123456";
// Uploaded files go to a throwaway folder during tests.
import os from "node:os";
import path from "node:path";
process.env.UPLOADS_DIR = path.join(os.tmpdir(), "nouvo-look-test-uploads");
