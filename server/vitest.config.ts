import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // mongodb-memory-server replica sets can take a while to download/start mongod
    hookTimeout: 180_000,
    testTimeout: 60_000,
    // run test files sequentially: parallel MongoMemoryReplSet instances race on the binary lockfile
    fileParallelism: false,
  },
});
