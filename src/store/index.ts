import type { Config } from "../config.js";
import { DynamoStore } from "./dynamodb.js";
import { MemoryStore } from "./memory.js";
import type { LinkStore } from "./types.js";

export function createStore(config: Config): LinkStore {
  if (config.store === "memory") return new MemoryStore();
  return new DynamoStore({
    tableName: config.dynamodbTable,
    region: config.awsRegion,
    ...(config.dynamodbEndpoint ? { endpoint: config.dynamodbEndpoint } : {}),
  });
}

export type { LinkRecord, LinkStore, NewLink } from "./types.js";
