import { ConflictError } from "../errors.js";
import type { ClickResult, LinkRecord, LinkStore, NewLink } from "./types.js";

export class MemoryStore implements LinkStore {
  private readonly rows = new Map<string, LinkRecord>();

  async create(link: NewLink): Promise<LinkRecord> {
    if (this.rows.has(link.code)) throw new ConflictError();
    const record: LinkRecord = {
      code: link.code,
      targetUrl: link.targetUrl,
      createdAt: new Date(),
      expiresAt: link.expiresAt,
      clicks: 0,
    };
    this.rows.set(link.code, record);
    return clone(record);
  }

  async get(code: string): Promise<LinkRecord | null> {
    const record = this.rows.get(code);
    return record ? clone(record) : null;
  }

  async incrementClicks(code: string): Promise<ClickResult> {
    const record = this.rows.get(code);
    if (!record) return "missing";
    if (isExpired(record)) return "expired";
    record.clicks += 1;
    return clone(record);
  }

  async delete(code: string): Promise<boolean> {
    return this.rows.delete(code);
  }

  async ping(): Promise<void> {
    return undefined;
  }

  async close(): Promise<void> {
    this.rows.clear();
  }
}

function isExpired(record: LinkRecord): boolean {
  return record.expiresAt !== null && record.expiresAt.getTime() <= Date.now();
}

function clone(record: LinkRecord): LinkRecord {
  return {
    code: record.code,
    targetUrl: record.targetUrl,
    createdAt: new Date(record.createdAt.getTime()),
    expiresAt: record.expiresAt ? new Date(record.expiresAt.getTime()) : null,
    clicks: record.clicks,
  };
}
