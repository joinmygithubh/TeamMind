import fs from "fs";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach } from "vitest";

let mongod: MongoMemoryServer | null = null;

export function setupTestDatabase() {
  beforeAll(async () => {
    const localMongod = "C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe";
    const systemBinary = fs.existsSync(localMongod) ? localMongod : undefined;

    mongod = await MongoMemoryServer.create({
      ...(systemBinary ? { binary: { systemBinary } } : {}),
      instance: {
        launchTimeout: 30000,
      },
    });
    await mongoose.connect(mongod.getUri());
  });

  beforeEach(async () => {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });
}
