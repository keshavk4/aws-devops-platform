import {
  ConditionalCheckFailedException,
  DeleteItemCommand,
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
  UpdateItemCommand,
} from "@aws-sdk/client-dynamodb";
import { ConflictError } from "../errors.js";
import { itemFromNew, recordFromItem } from "./dynamo-codec.js";
import type { ClickResult, LinkRecord, LinkStore, NewLink } from "./types.js";

export interface DynamoStoreOptions {
  tableName: string;
  region: string;
  endpoint?: string;
}

/**
 * Production store. The task role is limited to GetItem, PutItem, UpdateItem,
 * and DeleteItem on this table, so readiness uses GetItem rather than DescribeTable.
 */
export class DynamoStore implements LinkStore {
  private readonly client: DynamoDBClient;

  constructor(private readonly options: DynamoStoreOptions) {
    this.client = new DynamoDBClient({
      region: options.region,
      ...(options.endpoint ? { endpoint: options.endpoint } : {}),
    });
  }

  async create(link: NewLink): Promise<LinkRecord> {
    const now = new Date();
    try {
      await this.client.send(
        new PutItemCommand({
          TableName: this.options.tableName,
          Item: itemFromNew(link, now),
          ConditionExpression: "attribute_not_exists(pk)",
        }),
      );
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) throw new ConflictError();
      throw error;
    }
    return {
      code: link.code,
      targetUrl: link.targetUrl,
      createdAt: now,
      expiresAt: link.expiresAt,
      clicks: 0,
    };
  }

  async get(code: string): Promise<LinkRecord | null> {
    const output = await this.client.send(
      new GetItemCommand({
        TableName: this.options.tableName,
        Key: { pk: { S: code } },
        ConsistentRead: true,
      }),
    );
    return output.Item ? recordFromItem(output.Item) : null;
  }

  async incrementClicks(code: string): Promise<ClickResult> {
    try {
      const output = await this.client.send(
        new UpdateItemCommand({
          TableName: this.options.tableName,
          Key: { pk: { S: code } },
          UpdateExpression: "SET clicks = clicks + :one",
          ConditionExpression:
            "attribute_exists(pk) AND (attribute_not_exists(expires_at) OR expires_at > :now)",
          ExpressionAttributeValues: {
            ":one": { N: "1" },
            ":now": { S: new Date().toISOString() },
          },
          ReturnValues: "ALL_NEW",
        }),
      );
      if (!output.Attributes) throw new Error("DynamoDB update returned no attributes.");
      return recordFromItem(output.Attributes);
    } catch (error) {
      if (!(error instanceof ConditionalCheckFailedException)) throw error;
      const current = await this.get(code);
      if (!current) return "missing";
      if (current.expiresAt && current.expiresAt.getTime() <= Date.now()) return "expired";
      throw new Error("Conditional click update failed for a live link.");
    }
  }

  async delete(code: string): Promise<boolean> {
    const output = await this.client.send(
      new DeleteItemCommand({
        TableName: this.options.tableName,
        Key: { pk: { S: code } },
        ReturnValues: "ALL_OLD",
      }),
    );
    return Boolean(output.Attributes);
  }

  async ping(): Promise<void> {
    await this.client.send(
      new GetItemCommand({
        TableName: this.options.tableName,
        Key: { pk: { S: "__health__" } },
        ConsistentRead: true,
        ProjectionExpression: "pk",
      }),
    );
  }

  async close(): Promise<void> {
    this.client.destroy();
  }
}
