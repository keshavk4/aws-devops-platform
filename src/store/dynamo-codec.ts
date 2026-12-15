import type { AttributeValue } from "@aws-sdk/client-dynamodb";
import type { LinkRecord, NewLink } from "./types.js";

export function itemFromNew(link: NewLink, now: Date): Record<string, AttributeValue> {
  const item: Record<string, AttributeValue> = {
    pk: { S: link.code },
    target_url: { S: link.targetUrl },
    created_at: { S: now.toISOString() },
    clicks: { N: "0" },
  };
  if (link.expiresAt) {
    item.expires_at = { S: link.expiresAt.toISOString() };
    item.ttl = { N: String(Math.floor(link.expiresAt.getTime() / 1000)) };
  }
  return item;
}

export function recordFromItem(item: Record<string, AttributeValue>): LinkRecord {
  const code = item.pk?.S;
  const targetUrl = item.target_url?.S;
  const createdAt = item.created_at?.S;
  const clicks = item.clicks?.N;
  if (!code || !targetUrl || !createdAt || clicks === undefined) {
    throw new Error("DynamoDB item is missing required attributes.");
  }
  const expiresAt = item.expires_at?.S;
  return {
    code,
    targetUrl,
    createdAt: new Date(createdAt),
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    clicks: Number(clicks),
  };
}
