export type StoreDriver = "memory" | "dynamodb";

export interface Config {
  host: string;
  port: number;
  logLevel: string;
  store: StoreDriver;
  baseUrl: string;
  trustProxy: boolean;
  dynamodbTable: string;
  dynamodbEndpoint?: string;
  awsRegion: string;
  slugLength: number;
}

const LOG_LEVELS = new Set(["fatal", "error", "warn", "info", "debug", "trace", "silent"]);

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const store = env.STORE ?? "memory";
  if (store !== "memory" && store !== "dynamodb") {
    throw new Error(`Invalid STORE "${store}". Expected memory or dynamodb.`);
  }

  const port = parseInteger(env.PORT ?? "8080", "PORT");
  if (port < 1 || port > 65535) {
    throw new Error(`Invalid PORT "${env.PORT}". Expected 1-65535.`);
  }

  const slugLength = parseInteger(env.SLUG_LENGTH ?? "7", "SLUG_LENGTH");
  if (slugLength < 6 || slugLength > 12) {
    throw new Error("SLUG_LENGTH must be an integer from 6 to 12.");
  }

  const logLevel = env.LOG_LEVEL ?? "info";
  if (!LOG_LEVELS.has(logLevel)) {
    throw new Error(`Invalid LOG_LEVEL "${logLevel}".`);
  }

  const dynamodbTable = env.DYNAMODB_TABLE ?? "";
  if (store === "dynamodb" && dynamodbTable.length === 0) {
    throw new Error("DYNAMODB_TABLE is required when STORE=dynamodb.");
  }

  const endpoint = env.DYNAMODB_ENDPOINT?.trim();
  const baseUrl = (env.BASE_URL ?? `http://127.0.0.1:${port}`).replace(/\/+$/, "");

  return {
    host: env.HOST ?? "0.0.0.0",
    port,
    logLevel,
    store,
    baseUrl,
    trustProxy: env.TRUST_PROXY === "true",
    dynamodbTable,
    ...(endpoint ? { dynamodbEndpoint: endpoint } : {}),
    awsRegion: env.AWS_REGION ?? "ap-south-1",
    slugLength,
  };
}

function parseInteger(value: string, name: string): number {
  if (!/^\d+$/.test(value)) {
    throw new Error(`Invalid ${name} "${value}". Expected an integer.`);
  }
  return Number(value);
}
